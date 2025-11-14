import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Plus, Edit, TrendingUp, TrendingDown, Minus, CheckCircle } from "lucide-react";
import { useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface CustomerDetailProps {
  customerId: number;
}

export default function CustomerDetail({ customerId }: CustomerDetailProps) {
  const [, setLocation] = useLocation();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [isActivityDialogOpen, setIsActivityDialogOpen] = useState(false);

  const { data: customer, isLoading } = trpc.customers.getById.useQuery({ id: customerId });
  const { data: tasks } = trpc.tasks.byCustomer.useQuery({ customerId });
  const { data: activities } = trpc.activities.byCustomer.useQuery({ customerId });
  const { data: healthHistory } = trpc.healthHistory.byCustomer.useQuery({ customerId });

  const utils = trpc.useUtils();

  const updateMutation = trpc.customers.update.useMutation({
    onSuccess: () => {
      utils.customers.getById.invalidate({ id: customerId });
      utils.customers.list.invalidate();
      utils.customers.stats.invalidate();
      setIsEditDialogOpen(false);
      toast.success("Customer updated successfully");
    },
  });

  const createTaskMutation = trpc.tasks.create.useMutation({
    onSuccess: () => {
      utils.tasks.byCustomer.invalidate({ customerId });
      utils.tasks.list.invalidate();
      setIsTaskDialogOpen(false);
      toast.success("Task created successfully");
    },
  });

  const updateTaskMutation = trpc.tasks.update.useMutation({
    onSuccess: () => {
      utils.tasks.byCustomer.invalidate({ customerId });
      utils.tasks.list.invalidate();
      toast.success("Task updated successfully");
    },
  });

  const createActivityMutation = trpc.activities.create.useMutation({
    onSuccess: () => {
      utils.activities.byCustomer.invalidate({ customerId });
      utils.activities.recent.invalidate();
      setIsActivityDialogOpen(false);
      toast.success("Activity logged successfully");
    },
  });

  const handleUpdateCustomer = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    updateMutation.mutate({
      id: customerId,
      companyName: formData.get("companyName") as string,
      contactName: formData.get("contactName") as string || undefined,
      contactEmail: formData.get("contactEmail") as string || undefined,
      contactPhone: formData.get("contactPhone") as string || undefined,
      industry: formData.get("industry") as string || undefined,
      website: formData.get("website") as string || undefined,
      healthScore: parseInt(formData.get("healthScore") as string),
      notes: formData.get("notes") as string || undefined,
    });
  };

  const handleCreateTask = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const dueDateStr = formData.get("dueDate") as string;
    
    createTaskMutation.mutate({
      customerId,
      title: formData.get("title") as string,
      description: formData.get("description") as string || undefined,
      priority: formData.get("priority") as any,
      dueDate: dueDateStr ? new Date(dueDateStr) : undefined,
    });
  };

  const handleCreateActivity = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    createActivityMutation.mutate({
      customerId,
      type: formData.get("type") as any,
      title: formData.get("title") as string,
      content: formData.get("content") as string || undefined,
    });
  };

  const getHealthIcon = (status: string) => {
    const icons: Record<string, { icon: any; color: string }> = {
      healthy: { icon: TrendingUp, color: "text-green-600" },
      "at-risk": { icon: Minus, color: "text-yellow-600" },
      critical: { icon: TrendingDown, color: "text-red-600" },
    };
    const config = icons[status] || icons.healthy;
    const Icon = config.icon;
    return <Icon className={`h-6 w-6 ${config.color}`} />;
  };

  const getPriorityBadge = (priority: string) => {
    const variants: Record<string, any> = {
      urgent: "destructive",
      high: "default",
      medium: "secondary",
      low: "outline",
    };
    return <Badge variant={variants[priority] || "outline"}>{priority}</Badge>;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      completed: "default",
      "in-progress": "secondary",
      pending: "outline",
      cancelled: "destructive",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={() => setLocation("/customers")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Customers
        </Button>
        <Card className="bg-card text-card-foreground">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">Customer not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => setLocation("/customers")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Customers
        </Button>
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              Edit Customer
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl bg-card text-card-foreground">
            <DialogHeader>
              <DialogTitle>Edit Customer</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleUpdateCustomer} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="companyName">Company Name *</Label>
                  <Input id="companyName" name="companyName" defaultValue={customer.companyName} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactName">Contact Name</Label>
                  <Input id="contactName" name="contactName" defaultValue={customer.contactName || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactEmail">Contact Email</Label>
                  <Input id="contactEmail" name="contactEmail" type="email" defaultValue={customer.contactEmail || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactPhone">Contact Phone</Label>
                  <Input id="contactPhone" name="contactPhone" defaultValue={customer.contactPhone || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input id="industry" name="industry" defaultValue={customer.industry || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input id="website" name="website" type="url" defaultValue={customer.website || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="healthScore">Health Score (0-100)</Label>
                  <Input id="healthScore" name="healthScore" type="number" min="0" max="100" defaultValue={customer.healthScore} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" name="notes" defaultValue={customer.notes || ""} rows={4} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-card text-card-foreground">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl">{customer.companyName}</CardTitle>
              {customer.industry && (
                <Badge variant="outline" className="mt-2">
                  {customer.industry}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              {getHealthIcon(customer.healthStatus)}
              <div className="text-right">
                <div className="text-2xl font-bold text-foreground">{customer.healthScore}</div>
                <div className="text-xs text-muted-foreground capitalize">{customer.healthStatus}</div>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {customer.contactName && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Contact Name</p>
                <p className="text-foreground">{customer.contactName}</p>
              </div>
            )}
            {customer.contactEmail && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Email</p>
                <p className="text-foreground">{customer.contactEmail}</p>
              </div>
            )}
            {customer.contactPhone && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Phone</p>
                <p className="text-foreground">{customer.contactPhone}</p>
              </div>
            )}
            {customer.website && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Website</p>
                <a href={customer.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  {customer.website}
                </a>
              </div>
            )}
          </div>
          {customer.notes && (
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
              <p className="text-sm text-foreground whitespace-pre-wrap">{customer.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="activities">Activities</TabsTrigger>
          <TabsTrigger value="health">Health History</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={isTaskDialogOpen} onOpenChange={setIsTaskDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Task
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card text-card-foreground">
                <DialogHeader>
                  <DialogTitle>Create New Task</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateTask} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input id="title" name="title" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea id="description" name="description" rows={3} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="priority">Priority</Label>
                      <Select name="priority" defaultValue="medium">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dueDate">Due Date</Label>
                      <Input id="dueDate" name="dueDate" type="date" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setIsTaskDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createTaskMutation.isPending}>
                      {createTaskMutation.isPending ? "Creating..." : "Create Task"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {tasks && tasks.length > 0 ? (
            <div className="space-y-3">
              {tasks.map(task => (
                <Card key={task.id} className="bg-card text-card-foreground">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-medium text-foreground">{task.title}</h3>
                          {getStatusBadge(task.status)}
                          {getPriorityBadge(task.priority)}
                        </div>
                        {task.description && (
                          <p className="text-sm text-muted-foreground mb-2">{task.description}</p>
                        )}
                        {task.dueDate && (
                          <p className="text-xs text-muted-foreground">
                            Due: {new Date(task.dueDate).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      {task.status !== "completed" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateTaskMutation.mutate({ id: task.id, status: "completed" })}
                        >
                          <CheckCircle className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="bg-card text-card-foreground">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No tasks yet</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="activities" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={isActivityDialogOpen} onOpenChange={setIsActivityDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Log Activity
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card text-card-foreground">
                <DialogHeader>
                  <DialogTitle>Log New Activity</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateActivity} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">Type *</Label>
                    <Select name="type" defaultValue="note">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="call">Call</SelectItem>
                        <SelectItem value="meeting">Meeting</SelectItem>
                        <SelectItem value="note">Note</SelectItem>
                        <SelectItem value="support-ticket">Support Ticket</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="activityTitle">Title *</Label>
                    <Input id="activityTitle" name="title" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="content">Content</Label>
                    <Textarea id="content" name="content" rows={4} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setIsActivityDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createActivityMutation.isPending}>
                      {createActivityMutation.isPending ? "Logging..." : "Log Activity"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {activities && activities.length > 0 ? (
            <div className="space-y-3">
              {activities.map(activity => (
                <Card key={activity.id} className="bg-card text-card-foreground">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-foreground">{activity.title}</h3>
                        <Badge variant="outline">{activity.type}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                    {activity.content && (
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">{activity.content}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="bg-card text-card-foreground">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No activities logged yet</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="health" className="space-y-4">
          {healthHistory && healthHistory.length > 0 ? (
            <div className="space-y-3">
              {healthHistory.map(record => (
                <Card key={record.id} className="bg-card text-card-foreground">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        {getHealthIcon(record.healthStatus)}
                        <div>
                          <div className="font-medium text-foreground">Score: {record.healthScore}</div>
                          <div className="text-sm text-muted-foreground capitalize">{record.healthStatus}</div>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {new Date(record.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {record.notes && (
                      <p className="text-sm text-muted-foreground mt-2">{record.notes}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="bg-card text-card-foreground">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No health history recorded yet</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
